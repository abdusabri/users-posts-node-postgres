export const SORT_ORDER_ASC = 'asc' as const;
export const SORT_ORDER_DESC = 'desc' as const;

export type SortOrder = typeof SORT_ORDER_ASC | typeof SORT_ORDER_DESC;

export function isSortOrder(value: unknown): value is SortOrder {
    return value === SORT_ORDER_ASC || value === SORT_ORDER_DESC;
}
