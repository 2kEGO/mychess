import { useState } from 'react';
import { Icon } from './Icon.tsx';
import { chooseLook, currentLook } from './look.ts';

const LOOKS = [
  { look: 'light', label: 'Light', icon: 'sun' },
  { look: 'dark', label: 'Dark', icon: 'moon' },
] as const;

/** Light or dark look. The choice is remembered in this browser. */
export function LookOption() {
  const [chosen, setChosen] = useState(currentLook);
  return (
    <fieldset className="look">
      <legend className="vh">Look</legend>
      {LOOKS.map(({ look, label, icon }) => (
        <label key={look}>
          <input
            type="radio"
            name="look"
            checked={chosen === look}
            onChange={() => {
              chooseLook(look);
              setChosen(look);
            }}
          />
          <Icon name={icon} />
          {label}
        </label>
      ))}
    </fieldset>
  );
}
