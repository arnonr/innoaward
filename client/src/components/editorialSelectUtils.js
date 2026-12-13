/**
 * Normalize a primitive or object option into a uniform shape for EditorialSelect.
 * @param {string|number|object} option
 */
export function normalizeSelectOption(option) {
  if (option === null || option === undefined) {
    return {
      value: '',
      key: '',
      label: '',
      description: '',
      badge: '',
      searchText: '',
      disabled: false,
    };
  }

  if (typeof option !== 'object') {
    const str = String(option);
    return {
      value: option,
      key: str,
      label: str,
      description: '',
      badge: '',
      searchText: '',
      disabled: false,
    };
  }

  const value = option.value ?? '';
  const label = option.label ?? String(value);

  return {
    value,
    key: String(value),
    label: String(label),
    description: option.description ? String(option.description) : '',
    badge: option.badge ? String(option.badge) : '',
    searchText: option.searchText ? String(option.searchText) : '',
    disabled: Boolean(option.disabled),
  };
}

/**
 * Filter normalized select options by case-insensitive substring across label, description, badge, searchText, and key.
 * @param {Array} options
 * @param {string|null|undefined} query
 */
export function filterSelectOptions(options, query) {
  const list = Array.isArray(options) ? options : [];
  const trimmed = typeof query === 'string' ? query.trim().toLowerCase() : '';
  if (!trimmed) return list;

  return list.filter((rawOpt) => {
    const opt = normalizeSelectOption(rawOpt);
    const haystack = `${opt.label} ${opt.description} ${opt.badge} ${opt.searchText} ${opt.key}`.toLowerCase();
    return haystack.includes(trimmed);
  });
}

/**
 * Check whether a winner category matches any selected domain code (including legacy relatedCategoryIds).
 * Empty/nullish selection matches all categories.
 * @param {string} winnerCategory
 * @param {Array<string>} selectedDomains
 * @param {Array<object>} activeDomains
 */
export function matchesMultiDomainFilter(winnerCategory, selectedDomains, activeDomains) {
  if (!Array.isArray(selectedDomains) || selectedDomains.length === 0) {
    return true;
  }

  const domains = Array.isArray(activeDomains) ? activeDomains : [];
  return selectedDomains.some((selectedCode) => {
    if (winnerCategory === selectedCode) return true;
    const matchedDomain = domains.find(
      (d) => d.id === selectedCode || d.code === selectedCode
    );
    return Boolean(matchedDomain?.relatedCategoryIds?.includes(winnerCategory));
  });
}

/**
 * Check whether an item value matches any selected filter value.
 * Empty/nullish selection matches all items.
 * @param {string|number} itemValue
 * @param {Array<string|number>} selectedValues
 */
export function matchesMultiValueFilter(itemValue, selectedValues) {
  if (!Array.isArray(selectedValues) || selectedValues.length === 0) {
    return true;
  }
  const target = String(itemValue);
  return selectedValues.some((v) => String(v) === target);
}

/**
 * Find normalized option matching a value across string/number equivalence.
 * @param {Array} options
 * @param {string|number|null|undefined} value
 */
export function findOptionByValue(options, value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const list = Array.isArray(options) ? options : [];
  const target = String(value);
  for (const rawOpt of list) {
    const opt = normalizeSelectOption(rawOpt);
    if (opt.key === target) {
      return opt;
    }
  }
  return null;
}
