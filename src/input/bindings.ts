/** Every key the game listens to, by physical position so any keyboard layout works. */
export const KEYS = {
  skills: ['KeyQ', 'KeyW', 'KeyE', 'KeyR'], items: ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN'], altItems: ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'],
  waystone: 'KeyT', attack: 'KeyA', stop: 'KeyS', hold: 'KeyH', fortify: 'KeyG', shop: 'KeyP', altShop: 'KeyF', center: 'Space', follow: 'KeyY', scores: 'Tab', freeze: 'F9', talents: 'KeyU', back: 'Escape', help: 'F1',
} as const;
export const label = (code: string): string => code.replace(/^Key|^Digit/, '');
