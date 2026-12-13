import React, { useMemo, useRef } from 'react';
import { Select } from '@base-ui/react/select';
import { Combobox } from '@base-ui/react/combobox';
import { Check, ChevronDown, X } from 'lucide-react';
import {
  normalizeSelectOption,
  filterSelectOptions,
  findOptionByValue,
} from './editorialSelectUtils';

/**
 * Editorial Prestige select & searchable/multi-select combobox built on @base-ui/react.
 * Renders popups in a high-z-index Portal below the trigger so OS menus never overlap triggers or get clipped by modals.
 */
export default function EditorialSelect({
  id,
  ariaLabel,
  options = [],
  value,
  onChange,
  multiple = false,
  searchable = false,
  clearable = false,
  clearValue = '',
  placeholder = 'เลือก...',
  searchPlaceholder = 'พิมพ์ค้นหา...',
  emptyText = 'ไม่พบตัวเลือกที่ค้นหา',
  disabled = false,
  className = '',
  style,
  size = 'md',
}) {
  const containerRef = useRef(null);

  const normalized = useMemo(
    () => (Array.isArray(options) ? options.map(normalizeSelectOption) : []),
    [options]
  );

  const selectedOption = useMemo(
    () => (multiple ? null : findOptionByValue(normalized, value)),
    [multiple, normalized, value]
  );

  const selectedOptions = useMemo(() => {
    if (!multiple) return [];
    const arr = Array.isArray(value) ? value : [];
    return arr
      .map((val) => findOptionByValue(normalized, val))
      .filter(Boolean);
  }, [multiple, normalized, value]);

  const rootClasses = [
    'editorial-select-root',
    size === 'compact' ? 'is-compact' : '',
    multiple ? 'is-multiple' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  // Non-searchable single select uses Select.Root
  if (!multiple && !searchable) {
    const selectedKey = selectedOption ? selectedOption.key : '';

    return (
      <div className={rootClasses} style={style}>
        <Select.Root
          value={selectedKey}
          disabled={disabled}
          modal={false}
          onValueChange={(nextKey) => {
            const matched = normalized.find((opt) => opt.key === nextKey);
            if (matched && typeof onChange === 'function') {
              onChange(matched.value);
            }
          }}
        >
          <Select.Trigger
            id={id}
            aria-label={ariaLabel}
            className="editorial-select-trigger"
          >
            <span className="editorial-select-trigger-main">
              <Select.Value placeholder={placeholder}>
                {() =>
                  selectedOption ? (
                    <span className="editorial-select-value-text">
                      {selectedOption.label}
                    </span>
                  ) : (
                    <span className="editorial-select-placeholder">
                      {placeholder}
                    </span>
                  )
                }
              </Select.Value>
              {selectedOption?.badge && (
                <span className="editorial-select-badge">
                  {selectedOption.badge}
                </span>
              )}
            </span>
            <Select.Icon className="editorial-select-trigger-icon">
              <ChevronDown className="w-4 h-4 editorial-select-chevron" />
            </Select.Icon>
          </Select.Trigger>

          <Select.Portal>
            <Select.Positioner
              alignItemWithTrigger={false}
              side="bottom"
              align="start"
              sideOffset={6}
              collisionPadding={12}
              className="editorial-select-positioner"
            >
              <Select.Popup
                data-editorial-select-popup=""
                className="editorial-select-popup"
                onClick={(e) => e.stopPropagation()}
              >
                <Select.List className="editorial-select-list">
                  {normalized.map((opt) => (
                    <Select.Item
                      key={opt.key}
                      value={opt.key}
                      disabled={opt.disabled}
                      className="editorial-select-item"
                    >
                      <span className="editorial-select-item-check" aria-hidden="true">
                        <Select.ItemIndicator className="editorial-select-item-indicator">
                          <Check className="w-4 h-4" />
                        </Select.ItemIndicator>
                      </span>
                      <div className="editorial-select-item-content">
                        <div className="editorial-select-item-header">
                          <Select.ItemText className="editorial-select-item-label">
                            {opt.label}
                          </Select.ItemText>
                          {opt.badge && (
                            <span className="editorial-select-badge">
                              {opt.badge}
                            </span>
                          )}
                        </div>
                        {opt.description && (
                          <div className="editorial-select-desc">
                            {opt.description}
                          </div>
                        )}
                      </div>
                    </Select.Item>
                  ))}
                </Select.List>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </div>
    );
  }

  // Searchable single or multi-select uses Combobox.Root
  const isClearedSingle =
    !multiple && clearable && String(value ?? '') === String(clearValue ?? '');
  const comboboxValue = multiple
    ? selectedOptions
    : isClearedSingle
      ? null
      : selectedOption;

  return (
    <div className={rootClasses} style={style}>
      <Combobox.Root
        items={normalized}
        multiple={multiple}
        disabled={disabled}
        value={comboboxValue}
        itemToStringLabel={(opt) => (opt ? opt.label : '')}
        itemToStringValue={(opt) => (opt ? opt.key : '')}
        isItemEqualToValue={(a, b) => a?.key === b?.key}
        filter={(opt, query) => filterSelectOptions([opt], query).length > 0}
        onValueChange={(nextVal) => {
          if (typeof onChange !== 'function') return;
          if (multiple) {
            const arr = Array.isArray(nextVal) ? nextVal : [];
            onChange(arr.map((o) => o.value));
            return;
          }
          if (nextVal) {
            onChange(nextVal.value);
            return;
          }
          if (clearable) {
            onChange(clearValue);
          }
        }}
      >
        <Combobox.InputGroup
          ref={containerRef}
          className="editorial-select-control"
        >
          {multiple ? (
            <Combobox.Value>
              {(selectedValues) => {
                const items = Array.isArray(selectedValues) ? selectedValues : [];
                return (
                  <Combobox.Chips className="editorial-select-chips">
                    {items.map((opt) => (
                      <Combobox.Chip
                        key={opt.key}
                        className="editorial-select-chip"
                      >
                        <span className="editorial-select-chip-text">
                          {opt.label}
                        </span>
                        <Combobox.ChipRemove
                          className="editorial-select-chip-remove"
                          aria-label={`ลบ ${opt.label}`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </Combobox.ChipRemove>
                      </Combobox.Chip>
                    ))}
                    <Combobox.Input
                      id={id}
                      aria-label={ariaLabel}
                      className="editorial-select-input"
                      placeholder={items.length === 0 ? placeholder : searchPlaceholder}
                    />
                  </Combobox.Chips>
                );
              }}
            </Combobox.Value>
          ) : (
            <Combobox.Input
              id={id}
              aria-label={ariaLabel}
              className="editorial-select-input"
              placeholder={placeholder}
            />
          )}

          <div className="editorial-select-actions">
            {clearable && (
              <Combobox.Clear
                className="editorial-select-clear-btn"
                aria-label="ล้างตัวเลือก"
              >
                <X className="w-3.5 h-3.5" />
              </Combobox.Clear>
            )}
            <Combobox.Trigger
              className="editorial-select-trigger-icon"
              aria-label={ariaLabel ? `เปิดรายการ ${ariaLabel}` : 'เปิดรายการตัวเลือก'}
            >
              <ChevronDown className="w-4 h-4 editorial-select-chevron" />
            </Combobox.Trigger>
          </div>
        </Combobox.InputGroup>

        <Combobox.Portal>
          <Combobox.Positioner
            anchor={containerRef}
            side="bottom"
            align="start"
            sideOffset={6}
            collisionPadding={12}
            className="editorial-select-positioner"
          >
            <Combobox.Popup
              data-editorial-select-popup=""
              className="editorial-select-popup"
              onClick={(e) => e.stopPropagation()}
            >
              <Combobox.Empty className="editorial-select-empty">
                {emptyText}
              </Combobox.Empty>
              <Combobox.List className="editorial-select-list">
                {(opt) => (
                  <Combobox.Item
                    key={opt.key}
                    value={opt}
                    disabled={opt.disabled}
                    className="editorial-select-item"
                  >
                    <span className="editorial-select-item-check" aria-hidden="true">
                      <Combobox.ItemIndicator className="editorial-select-item-indicator">
                        <Check className="w-4 h-4" />
                      </Combobox.ItemIndicator>
                    </span>
                    <div className="editorial-select-item-content">
                      <div className="editorial-select-item-header">
                        <span className="editorial-select-item-label">
                          {opt.label}
                        </span>
                        {opt.badge && (
                          <span className="editorial-select-badge">
                            {opt.badge}
                          </span>
                        )}
                      </div>
                      {opt.description && (
                        <div className="editorial-select-desc">
                          {opt.description}
                        </div>
                      )}
                    </div>
                  </Combobox.Item>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    </div>
  );
}
