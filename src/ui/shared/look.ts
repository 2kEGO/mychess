export type Look = 'light' | 'dark';

/** The script in index.html has already applied the remembered look by the time this is asked. */
export function currentLook(): Look {
  return document.documentElement.dataset.look === 'dark' ? 'dark' : 'light';
}

export function chooseLook(look: Look): void {
  document.documentElement.dataset.look = look;
  localStorage.setItem('look', look);
}
