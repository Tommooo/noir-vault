/**
 * The two pictures of the print on its wall, and where the print itself sits in each: left, top, width, as shares of the picture.
 * Measured by fitting the artwork to the finished renders. `focus` is the part kept in view when the screen has another shape.
 */
export const WALL = {
  wide: { width: 2880, height: 1620, print: [0.58053, 0.15479, 0.17861], focus: [0.78, 0] },
  tall: { width: 1290, height: 2795, print: [0.26375, 0.09912, 0.47174], focus: [0.5, 0] },
} as const;
