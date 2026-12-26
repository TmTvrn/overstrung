/** The rounds of a dividing floor: so many marbles in each. */
export const marbles = (...counts) => counts.map(n => Array(n).fill('marble'));
