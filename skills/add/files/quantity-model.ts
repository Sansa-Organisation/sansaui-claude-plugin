"use client";

/**
 * Whether nothing has been added yet, so the stepper shows its Add button: at zero, or below a minimum order. A
 * counter that starts higher, such as at least one guest, has no such state.
 */
export const atStart = (value: number, min: number) => value < min || (min === 0 && value <= 0);

/** What is read out after a change. */
export const quantityWords = (value: number, min: number, label: string) => (min === 0 ? `${value} in cart` : `${label}: ${value}`);
