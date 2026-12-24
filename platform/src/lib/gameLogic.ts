export function matchesSequence(input: string, target: number[]): boolean {
  return target.length > 0 && input === target.join('');
}

export function isAuthBurstSignal(choice: string): boolean {
  return choice === 'auth-burst';
}
