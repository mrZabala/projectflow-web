import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type Theme } from '../../context/ThemeContext';

const options: { value: Theme; label: string; Icon: typeof Sun }[] = [
  { value: 'light', label: 'Tema claro', Icon: Sun },
  { value: 'dark', label: 'Tema oscuro', Icon: Moon },
  { value: 'system', label: 'Usar tema del sistema', Icon: Monitor },
];

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const selected = options.find((option) => option.value === theme) ?? options[2];
  const Icon = selected.Icon;

  function handleChange(value: string) {
    const option = options.find((item) => item.value === value);
    if (option) setTheme(option.value);
  }

  return (
    <label className="relative inline-flex h-9 items-center gap-2 rounded-lg border border-border-default bg-surface px-2.5 text-secondary transition hover:bg-surface-subtle">
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="sr-only">Preferencia de tema</span>
      <select
        aria-label="Preferencia de tema"
        value={theme}
        onChange={(event) => handleChange(event.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <span className="hidden text-xs sm:inline">{selected.label}</span>
    </label>
  );
}
