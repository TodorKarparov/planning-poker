export function randomAnimalName(): string {
  const adjectives = ['Brave', 'Calm', 'Clever', 'Curious', 'Daring', 'Eager', 'Gentle', 'Jolly', 'Lively', 'Nimble', 'Playful', 'Quiet', 'Sunny', 'Swift', 'Wise', 'Witty'];
  const animals = ['Badger', 'Bear', 'Capybara', 'Dolphin', 'Fox', 'Koala', 'Lemur', 'Lynx', 'Narwhal', 'Otter', 'Owl', 'Panda', 'Penguin', 'Rabbit', 'Tiger', 'Wombat'];
  return `${adjectives[Math.floor(Math.random() * adjectives.length)]} ${animals[Math.floor(Math.random() * animals.length)]}`;
}

export function nameError(value: string, optional = false): string {
  if (!optional && !value.trim()) return 'Enter your display name.';
  return value.trim().length > 40 ? 'Use 40 characters or fewer.' : '';
}

export function formError(message: string): void {
  const alert = document.getElementById('form-error')!;
  alert.querySelector('[data-inline-alert-title]')!.textContent = message;
  alert.hidden = !message;
}

export function validateNames(form: HTMLFormElement): boolean {
  let first: HTMLInputElement | undefined;
  for (const input of form.querySelectorAll<HTMLInputElement>('[data-name]')) {
    const message = nameError(input.value, !input.required);
    document.getElementById(`${input.id}-error`)!.textContent = message;
    input.setAttribute('aria-invalid', String(Boolean(message)));
    if (message) first ??= input;
  }
  first?.focus();
  return !first;
}
