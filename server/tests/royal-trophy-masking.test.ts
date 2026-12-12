import { describe, expect, test } from "bun:test";
import {
  HONORARY_TROPHY_SHORT_TH,
  HONORARY_TROPHY_TITLE_TH,
  KMUTNB_TROPHY_SHORT_TH,
  KMUTNB_TROPHY_TITLE_TH,
  ROYAL_TROPHY_SHORT_TH,
  ROYAL_TROPHY_TITLE_TH,
  maskPrizeBreakdown,
  maskRoyalTrophyText,
  resolvePublicTrophyFields,
} from "../src/modules/config/competition-defaults";

const FORBIDDEN_WHEN_HIDDEN = [
  "ถ้วยพระราชทาน",
  "พระเทพ",
  "สมเด็จพระกนิษฐา",
  "กรมสมเด็จ",
  "สยามบรมราชกุมารี",
  "Royal Trophy",
  "Princess",
  "Sirindhorn",
  "โล่",
];

describe("Royal Trophy Visibility Masking Utilities", () => {
  test("HONORARY_TROPHY constants use ถ้วยรางวัลเกียรติยศ and never mention โล่", () => {
    expect(HONORARY_TROPHY_TITLE_TH).toBe("ถ้วยรางวัลเกียรติยศ");
    expect(HONORARY_TROPHY_SHORT_TH).toBe("ถ้วยรางวัลเกียรติยศ");
    expect(HONORARY_TROPHY_TITLE_TH).not.toContain("โล่");
  });

  test("maskRoyalTrophyText preserves original strings when published=true and strips all Royal/Princess variants when published=false", () => {
    expect(maskRoyalTrophyText(null, false)).toBe("");
    expect(maskRoyalTrophyText(undefined, true)).toBe("");

    const samples = [
      ROYAL_TROPHY_TITLE_TH,
      "ได้รับถ้วยพระราชทานจาก สมเด็จพระกนิษฐาธิราชเจ้า กรมสมเด็จพระเทพรัตนราชสุดา ฯ สยามบรมราชกุมารี พร้อมเกียรติบัตร และเงินรางวัล 40,000 บาท",
      "ชิงถ้วยพระราชทานฯ และถ้วยรางวัล มจพ. เงินรางวัลรวม 255,000 บาท",
      "รางวัลชนะเลิศ (ถ้วยพระราชทานฯ)",
      "ถ้วยพระราชทาน",
      "Grand Prize - Royal Trophy",
      "Royal Trophy of HRH Princess Maha Chakri Sirindhorn",
    ];

    for (const sample of samples) {
      expect(maskRoyalTrophyText(sample, true)).toBe(sample);

      const masked = maskRoyalTrophyText(sample, false);
      expect(masked.length).toBeGreaterThan(0);
      expect(masked).not.toMatch(/\s{2,}/);
      for (const forbidden of FORBIDDEN_WHEN_HIDDEN) {
        expect(masked).not.toContain(forbidden);
      }
    }

    expect(maskRoyalTrophyText(ROYAL_TROPHY_TITLE_TH, false)).toBe("ถ้วยรางวัลเกียรติยศ");
    expect(maskRoyalTrophyText("รางวัลชนะเลิศ (ถ้วยพระราชทานฯ)", false)).toBe(
      "รางวัลชนะเลิศ (ถ้วยรางวัลเกียรติยศ)"
    );
    expect(maskRoyalTrophyText("Grand Prize - Royal Trophy", false)).toBe(
      "Grand Prize - Honorary Trophy"
    );
    expect(
      maskRoyalTrophyText("Royal Trophy of HRH Princess Maha Chakri Sirindhorn", false)
    ).toBe("Honorary Trophy");
    expect(
      maskRoyalTrophyText(
        "ได้รับถ้วยพระราชทานจาก สมเด็จพระกนิษฐาธิราชเจ้า กรมสมเด็จพระเทพรัตนราชสุดา ฯ สยามบรมราชกุมารี พร้อมเกียรติบัตร",
        false
      )
    ).toBe("ได้รับถ้วยรางวัลเกียรติยศ พร้อมเกียรติบัตร");
  });

  test("resolvePublicTrophyFields honors isRoyalTrophy and royalTrophyPublished", () => {
    expect(
      resolvePublicTrophyFields({
        isRoyalTrophy: true,
        royalTrophyPublished: false,
        trophyTitleTh: ROYAL_TROPHY_TITLE_TH,
        trophyShortTh: ROYAL_TROPHY_SHORT_TH,
      })
    ).toEqual({
      trophyTitleTh: HONORARY_TROPHY_TITLE_TH,
      trophyShortTh: HONORARY_TROPHY_SHORT_TH,
    });

    expect(
      resolvePublicTrophyFields({
        isRoyalTrophy: true,
        royalTrophyPublished: true,
        trophyTitleTh: null,
        trophyShortTh: "  ",
      })
    ).toEqual({
      trophyTitleTh: ROYAL_TROPHY_TITLE_TH,
      trophyShortTh: ROYAL_TROPHY_SHORT_TH,
    });

    expect(
      resolvePublicTrophyFields({
        isRoyalTrophy: false,
        royalTrophyPublished: false,
        trophyTitleTh: null,
        trophyShortTh: null,
      })
    ).toEqual({
      trophyTitleTh: KMUTNB_TROPHY_TITLE_TH,
      trophyShortTh: KMUTNB_TROPHY_SHORT_TH,
    });
  });

  test("maskPrizeBreakdown masks honorTextTh only when royalTrophyPublished is false and drops malformed entries", () => {
    const raw = [
      null,
      123,
      { tier: "GRAND_WINNER", labelTh: "ชนะเลิศ", count: 1, honorTextTh: "ถ้วยพระราชทานฯ + เกียรติบัตร" },
      { tier: "RUNNER_UP_1", labelTh: "รองชนะเลิศอันดับ 1", count: 1, honorTextTh: "เกียรติบัตร" },
    ];

    const hidden = maskPrizeBreakdown(raw, false);
    expect(hidden.length).toBe(2);
    expect(hidden[0]?.honorTextTh).toBe("ถ้วยรางวัลเกียรติยศ + เกียรติบัตร");
    expect(hidden[1]?.honorTextTh).toBe("เกียรติบัตร");

    const published = maskPrizeBreakdown(raw, true);
    expect(published.length).toBe(2);
    expect(published[0]?.honorTextTh).toBe("ถ้วยพระราชทานฯ + เกียรติบัตร");
  });
});
