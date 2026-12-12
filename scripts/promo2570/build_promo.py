#!/usr/bin/env python3
"""Master build orchestrator for the KMUTNB Innovation Awards 2570 promo video & web assets."""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent.parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

import cdp_renderer  # noqa: E402
import fonts_setup  # noqa: E402

FFMPEG = cdp_renderer.FFMPEG_BIN
FFPROBE = "/opt/homebrew/bin/ffprobe"


def run_cmd(cmd: list[str], desc: str) -> None:
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"{desc} failed (exit {res.returncode}):\n{res.stderr}")


def probe_json(path: Path) -> dict[str, Any]:
    out = subprocess.check_output(
        [
            FFPROBE,
            "-v",
            "error",
            "-show_format",
            "-show_streams",
            "-of",
            "json",
            str(path),
        ],
        text=True,
    )
    return json.loads(out)


def build_clip(
    clip: dict[str, Any],
    cfg: dict[str, Any],
    out_path: Path,
    fps: int,
) -> Path:
    src = REPO_ROOT / clip["source"]
    if not src.exists():
        raise FileNotFoundError(f"Missing footage asset: {src}")

    dur = float(clip["duration_sec"])
    crop = cfg["crops"][clip["crop_preset"]]
    grade = cfg["grade"][clip["grade_preset"]]
    out_path.parent.mkdir(parents=True, exist_ok=True)

    if clip["type"] == "image":
        frames = max(1, round(dur * fps))
        # High-res upscale before zoompan avoids subpixel jitter
        vf = (
            f"scale=3840:-1,"
            f"zoompan=z='min(zoom+0.00045,1.08)':d={frames}:"
            f"x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1920x1080:fps={fps},"
            f"{grade},setsar=1,format=yuv420p"
        )
        cmd = [
            FFMPEG,
            "-y",
            "-v",
            "error",
            "-loop",
            "1",
            "-i",
            str(src),
            "-vf",
            vf,
            "-t",
            f"{dur:.3f}",
            "-an",
            "-c:v",
            "libx264",
            "-crf",
            "12",
            "-preset",
            "fast",
            "-pix_fmt",
            "yuv420p",
            str(out_path),
        ]
        run_cmd(cmd, f"Build image clip {out_path.name}")
    else:
        start = float(clip["start_sec"])
        vf = f"{crop},{grade},fps={fps},setpts=PTS-STARTPTS,format=yuv420p"
        cmd = [
            FFMPEG,
            "-y",
            "-v",
            "error",
            "-ss",
            f"{start:.3f}",
            "-t",
            f"{dur:.3f}",
            "-i",
            str(src),
            "-an",
            "-vf",
            vf,
            "-c:v",
            "libx264",
            "-crf",
            "12",
            "-preset",
            "fast",
            "-pix_fmt",
            "yuv420p",
            str(out_path),
        ]
        run_cmd(cmd, f"Build video clip {out_path.name}")

    return out_path


def concat_videos(paths: list[Path], out_path: Path, crf: int = 12) -> Path:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    cmd = [FFMPEG, "-y", "-v", "error"]
    for p in paths:
        cmd.extend(["-i", str(p)])
    inputs_str = "".join(f"[{i}:v]" for i in range(len(paths)))
    cmd.extend(
        [
            "-filter_complex",
            f"{inputs_str}concat=n={len(paths)}:v=1:a=0[v]",
            "-map",
            "[v]",
            "-an",
            "-c:v",
            "libx264",
            "-crf",
            str(crf),
            "-preset",
            "fast",
            "-pix_fmt",
            "yuv420p",
            str(out_path),
        ]
    )
    run_cmd(cmd, f"Concat into {out_path.name}")
    return out_path


def build_music_bed(cfg: dict[str, Any], out_audio: Path) -> Path:
    audio_cfg = cfg["audio"]
    segs = audio_cfg["segments"]
    assert len(segs) == 2
    s0, s1 = segs[0], segs[1]
    src0 = REPO_ROOT / s0["source"]
    src1 = REPO_ROOT / s1["source"]
    xf = float(audio_cfg["crossfade_sec"])
    fi = float(audio_cfg["fade_in_sec"])
    fo = float(audio_cfg["fade_out_sec"])
    total_dur = float(cfg["promo_duration_sec"])
    fade_out_start = max(0.0, total_dur - fo)
    loudnorm = audio_cfg["loudnorm"]

    out_audio.parent.mkdir(parents=True, exist_ok=True)
    filter_complex = (
        f"[0:a]atrim={s0['start_sec']}:{s0['end_sec']},asetpts=PTS-STARTPTS[a0];"
        f"[1:a]atrim={s1['start_sec']}:{s1['end_sec']},asetpts=PTS-STARTPTS[a1];"
        f"[a0][a1]acrossfade=d={xf}:c1=tri:c2=tri,"
        f"atrim=0:{total_dur:.3f},asetpts=PTS-STARTPTS,"
        f"afade=t=in:st=0:d={fi},"
        f"afade=t=out:st={fade_out_start:.3f}:d={fo},"
        f"{loudnorm}[aout]"
    )
    cmd = [
        FFMPEG,
        "-y",
        "-v",
        "error",
        "-i",
        str(src0),
        "-i",
        str(src1),
        "-filter_complex",
        filter_complex,
        "-map",
        "[aout]",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-ar",
        "48000",
        "-ac",
        "2",
        str(out_audio),
    ]
    run_cmd(cmd, "Build clean crossfaded music bed")
    return out_audio


def render_chrome_overlays(
    cfg: dict[str, Any],
    build_dir: Path,
    only_scenes: set[str] | None = None,
) -> dict[str, Path]:
    overlays_dir = build_dir / "overlays"
    overlays_dir.mkdir(parents=True, exist_ok=True)
    fps = int(cfg["fps"])
    w = int(cfg["width"])
    h = int(cfg["height"])

    rendered: dict[str, Path] = {}
    with (
        cdp_renderer.LocalAssetServer(REPO_ROOT) as srv,
        cdp_renderer.ChromeCDPRenderer(width=w, height=h) as chrome,
    ):
        for act in cfg["acts"]:
            act_id = act["id"]
            mov_path = overlays_dir / f"{act_id}.mov"
            if only_scenes is not None and act_id not in only_scenes and mov_path.exists():
                rendered[act_id] = mov_path
                continue
            scene_url = f"{srv.base_url}/scripts/promo2570/scenes/{act['scene']}"
            print(f"  [Chrome CDP] Rendering {act['scene']} ({act['duration_sec']}s @ {fps}fps)...", flush=True)
            chrome.render_scene_to_mov(
                url=scene_url,
                duration_sec=float(act["duration_sec"]),
                fps=fps,
                output_mov=mov_path,
                transparent=bool(act.get("transparent", True)),
                width=w,
                height=h,
            )
            rendered[act_id] = mov_path

        hp = cfg["hero_preview"]
        hero_end_mov = overlays_dir / "hero_end.mov"
        if only_scenes is not None and "hero_end" not in only_scenes and hero_end_mov.exists():
            rendered["hero_end"] = hero_end_mov
        else:
            hero_end_url = f"{srv.base_url}/scripts/promo2570/scenes/{hp['end_scene']}"
            print(
                f"  [Chrome CDP] Rendering {hp['end_scene']} ({hp['end_duration_sec']}s @ {hp['fps']}fps)...",
                flush=True,
            )
            chrome.render_scene_to_mov(
                url=hero_end_url,
                duration_sec=float(hp["end_duration_sec"]),
                fps=int(hp["fps"]),
                output_mov=hero_end_mov,
                transparent=True,
                width=w,
                height=h,
            )
            rendered["hero_end"] = hero_end_mov

        poster_out = REPO_ROOT / cfg["outputs"]["poster"]
        if only_scenes is not None and "poster" not in only_scenes and poster_out.exists():
            rendered["poster"] = poster_out
        else:
            poster_url = f"{srv.base_url}/scripts/promo2570/scenes/{hp['poster_scene']}"
            print(f"  [Chrome CDP] Rendering {hp['poster_scene']} -> {poster_out.name}...", flush=True)
            chrome.render_still_image(
                url=poster_url,
                time_ms=float(hp["poster_time_ms"]),
                output_path=poster_out,
                transparent=False,
                width=w,
                height=h,
                fmt="jpeg",
                quality=92,
            )
            rendered["poster"] = poster_out

    return rendered


def build_hero_preview(
    cfg: dict[str, Any],
    act_bases: dict[str, Path],
    hero_end_mov: Path,
    build_dir: Path,
) -> Path:
    hp = cfg["hero_preview"]
    w = int(hp["width"])
    h = int(hp["height"])
    fps = int(hp["fps"])
    max_bytes = int(hp["max_bytes"])
    out_path = REPO_ROOT / cfg["outputs"]["hero_preview"]
    out_path.parent.mkdir(parents=True, exist_ok=True)

    # Slice clean un-overlaid base footage (zero lower-edge YouTube captions!)
    hero_raw = build_dir / "hero_preview_clean_master.mp4"
    # Total duration: 2.0 + 6*(1.0) + 1.2 + 1.3 + 3.5 = 14.0s
    filter_complex = (
        f"[0:v]trim=6.5:8.5,setpts=PTS-STARTPTS[h0];"
        f"[1:v]trim=0.2:1.2,setpts=PTS-STARTPTS[h1];"
        f"[1:v]trim=1.7:2.7,setpts=PTS-STARTPTS[h2];"
        f"[1:v]trim=3.2:4.2,setpts=PTS-STARTPTS[h3];"
        f"[1:v]trim=4.7:5.7,setpts=PTS-STARTPTS[h4];"
        f"[1:v]trim=6.2:7.2,setpts=PTS-STARTPTS[h5];"
        f"[1:v]trim=10.7:11.7,setpts=PTS-STARTPTS[h6];"
        f"[2:v]trim=0.2:1.4,setpts=PTS-STARTPTS[h7];"
        f"[2:v]trim=3.6:4.9,setpts=PTS-STARTPTS[h8];"
        f"[3:v]trim=0.0:3.5,setpts=PTS-STARTPTS,fps={fps}[bg5];"
        f"[4:v]fps={fps},setpts=PTS-STARTPTS[ov5];"
        f"[bg5][ov5]overlay=format=auto:shortest=1[h9_30];"
        f"[h0][h1][h2][h3][h4][h5][h6][h7][h8]concat=n=9:v=1:a=0,fps={fps}[montage];"
        f"[montage][h9_30]concat=n=2:v=1:a=0,"
        f"scale={w}:{h}:flags=lanczos,setsar=1,format=yuv420p,"
        f"fade=t=in:st=0:d=0.35:color=#0B1120,"
        f"fade=t=out:st=13.55:d=0.45:color=#0B1120[vout]"
    )
    run_cmd(
        [
            FFMPEG,
            "-y",
            "-v",
            "error",
            "-i",
            str(act_bases["act1"]),
            "-i",
            str(act_bases["act2"]),
            "-i",
            str(act_bases["act3"]),
            "-i",
            str(act_bases["act5"]),
            "-i",
            str(hero_end_mov),
            "-filter_complex",
            filter_complex,
            "-map",
            "[vout]",
            "-an",
            "-c:v",
            "libx264",
            "-crf",
            "12",
            "-preset",
            "fast",
            "-pix_fmt",
            "yuv420p",
            str(hero_raw),
        ],
        "Assemble HUD-safe Hero preview intermediate",
    )

    for bitrate in ("780k", "640k", "520k"):
        maxrate = f"{int(int(bitrate[:-1]) * 1.18)}k"
        bufsize = f"{int(int(bitrate[:-1]) * 1.8)}k"
        run_cmd(
            [
                FFMPEG,
                "-y",
                "-v",
                "error",
                "-i",
                str(hero_raw),
                "-an",
                "-c:v",
                "libx264",
                "-profile:v",
                "main",
                "-level",
                "4.0",
                "-b:v",
                bitrate,
                "-maxrate",
                maxrate,
                "-bufsize",
                bufsize,
                "-preset",
                "slow",
                "-pix_fmt",
                "yuv420p",
                "-color_range",
                "tv",
                "-movflags",
                "+faststart",
                str(out_path),
            ],
            f"Encode Hero preview @ {bitrate}",
        )
        size = out_path.stat().st_size
        if size <= max_bytes:
            print(f"  [Hero Preview] {out_path.name}: {size / 1024:.1f} KB (<= {max_bytes / 1024:.0f} KB OK)")
            return out_path

    raise RuntimeError(
        f"Hero preview {out_path} is {out_path.stat().st_size} bytes (> {max_bytes})"
    )


def generate_qa_artifacts(cfg: dict[str, Any], build_dir: Path) -> None:
    qa_dir = build_dir / "qa"
    kf_dir = qa_dir / "key_frames"
    qa_dir.mkdir(parents=True, exist_ok=True)
    kf_dir.mkdir(parents=True, exist_ok=True)

    yt_master = REPO_ROOT / cfg["outputs"]["youtube_master"]
    hero_prev = REPO_ROOT / cfg["outputs"]["hero_preview"]

    run_cmd(
        [
            FFMPEG,
            "-y",
            "-v",
            "error",
            "-i",
            str(yt_master),
            "-vf",
            "fps=0.5,scale=384:216,tile=5x5",
            "-frames:v",
            "1",
            str(qa_dir / "promo_2570_sheet.jpg"),
        ],
        "Generate promo 2570 contact sheet",
    )
    run_cmd(
        [
            FFMPEG,
            "-y",
            "-v",
            "error",
            "-i",
            str(hero_prev),
            "-vf",
            "fps=1,scale=320:180,tile=4x4",
            "-frames:v",
            "1",
            str(qa_dir / "hero_preview_sheet.jpg"),
        ],
        "Generate hero preview contact sheet",
    )

    for ts in (2.0, 5.2, 8.9, 10.5, 15.5, 17.2, 23.5, 31.0, 39.5):
        out_png = kf_dir / f"kf_{ts:05.2f}s.png"
        run_cmd(
            [
                FFMPEG,
                "-y",
                "-v",
                "error",
                "-ss",
                f"{ts:.2f}",
                "-i",
                str(yt_master),
                "-frames:v",
                "1",
                str(out_png),
            ],
            f"Extract keyframe @ {ts}s",
        )


def main() -> None:
    parser = argparse.ArgumentParser(description="Build KMUTNB Innovation Awards 2570 Promo")
    parser.add_argument(
        "--skip-chrome",
        action="store_true",
        help="Reuse existing rendered overlay .mov files in .build/overlays/",
    )
    parser.add_argument(
        "--qa-only",
        action="store_true",
        help="Only regenerate QA contact sheets and key frames from existing outputs",
    )
    parser.add_argument(
        "--scenes",
        type=str,
        default="",
        help="Comma-separated scene ids to re-render via Chrome CDP (e.g. act4); reuses others",
    )
    args = parser.parse_args()

    t0 = time.monotonic()
    cfg = json.loads((SCRIPT_DIR / "config.json").read_text(encoding="utf-8"))
    build_dir = SCRIPT_DIR / ".build"
    build_dir.mkdir(parents=True, exist_ok=True)

    if args.qa_only:
        generate_qa_artifacts(cfg, build_dir)
        print("QA artifacts regenerated.")
        return

    print("1/6 Ensuring local Editorial Prestige fonts...")
    fonts_setup.ensure_local_fonts(SCRIPT_DIR / "fonts")

    print("2/6 Building watermark-cropped, color-graded base footage acts...")
    fps = int(cfg["fps"])
    act_bases: dict[str, Path] = {}
    clips_dir = build_dir / "clips"
    for act in cfg["acts"]:
        act_id = act["id"]
        clip_paths: list[Path] = []
        for idx, clip in enumerate(act["clips"]):
            clip_out = clips_dir / f"{act_id}_c{idx:02d}.mp4"
            build_clip(clip, cfg, clip_out, fps=fps)
            clip_paths.append(clip_out)
        act_base = build_dir / f"{act_id}_base.mp4"
        if len(clip_paths) == 1:
            act_base.write_bytes(clip_paths[0].read_bytes())
        else:
            concat_videos(clip_paths, act_base, crf=12)
        act_bases[act_id] = act_base

    print("3/6 Building clean crossfaded instrumental music bed (-14 LUFS)...")
    music_path = build_dir / "music_42s.m4a"
    build_music_bed(cfg, music_path)

    overlays_dir = build_dir / "overlays"
    if args.skip_chrome and (overlays_dir / "hero_end.mov").exists():
        print("4/6 Reusing cached Chrome CDP overlay tracks (--skip-chrome)...")
        overlays = {act["id"]: overlays_dir / f"{act['id']}.mov" for act in cfg["acts"]}
        overlays["hero_end"] = overlays_dir / "hero_end.mov"
    else:
        only_scenes = (
            {s.strip() for s in args.scenes.split(",") if s.strip()}
            if args.scenes.strip()
            else None
        )
        print("4/6 Rendering 30fps Chrome CDP kinetic motion overlays & poster...", flush=True)
        overlays = render_chrome_overlays(cfg, build_dir, only_scenes=only_scenes)

    print("5/6 Compositing 5 acts and encoding YouTube Master + Web Modal Promo...")
    comp_acts: list[Path] = []
    for act in cfg["acts"]:
        act_id = act["id"]
        comp_path = build_dir / f"{act_id}_comp.mp4"
        run_cmd(
            [
                FFMPEG,
                "-y",
                "-v",
                "error",
                "-i",
                str(act_bases[act_id]),
                "-i",
                str(overlays[act_id]),
                "-filter_complex",
                "[0:v][1:v]overlay=format=auto:shortest=1[v]",
                "-map",
                "[v]",
                "-an",
                "-c:v",
                "libx264",
                "-crf",
                "12",
                "-preset",
                "fast",
                "-pix_fmt",
                "yuv420p",
                str(comp_path),
            ],
            f"Composite {act_id}",
        )
        comp_acts.append(comp_path)

    full_video_silent = build_dir / "promo_2570_comp_silent.mp4"
    concat_videos(comp_acts, full_video_silent, crf=12)

    yt_master = REPO_ROOT / cfg["outputs"]["youtube_master"]
    yt_master.parent.mkdir(parents=True, exist_ok=True)
    run_cmd(
        [
            FFMPEG,
            "-y",
            "-v",
            "error",
            "-i",
            str(full_video_silent),
            "-i",
            str(music_path),
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-c:v",
            "libx264",
            "-profile:v",
            "high",
            "-level",
            "4.1",
            "-crf",
            "17",
            "-preset",
            "medium",
            "-pix_fmt",
            "yuv420p",
            "-color_range",
            "tv",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-ar",
            "48000",
            "-movflags",
            "+faststart",
            "-shortest",
            str(yt_master),
        ],
        "Encode YouTube/Facebook 1080p master",
    )

    web_modal = REPO_ROOT / cfg["outputs"]["web_modal"]
    web_modal.parent.mkdir(parents=True, exist_ok=True)
    run_cmd(
        [
            FFMPEG,
            "-y",
            "-v",
            "error",
            "-i",
            str(full_video_silent),
            "-i",
            str(music_path),
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-c:v",
            "libx264",
            "-profile:v",
            "high",
            "-level",
            "4.1",
            "-crf",
            "22",
            "-preset",
            "medium",
            "-pix_fmt",
            "yuv420p",
            "-color_range",
            "tv",
            "-c:a",
            "aac",
            "-b:a",
            "128k",
            "-ar",
            "48000",
            "-movflags",
            "+faststart",
            "-shortest",
            str(web_modal),
        ],
        "Encode Web Modal 1080p promo",
    )

    print("6/6 Building HUD-safe silent Hero preview loop & QA contact sheets...")
    build_hero_preview(cfg, act_bases, overlays["hero_end"], build_dir)
    generate_qa_artifacts(cfg, build_dir)

    elapsed = time.monotonic() - t0
    print(f"\nDONE in {elapsed:.1f}s!")
    for key, rel in cfg["outputs"].items():
        p = REPO_ROOT / rel
        size_mb = p.stat().st_size / (1024 * 1024)
        print(f"  - {key}: {rel} ({size_mb:.2f} MB)")


if __name__ == "__main__":
    main()
