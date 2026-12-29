/**
 * Marca discreta do sistema: chama estilizada (combate a incêndio).
 * Placeholder até a identidade oficial da Jumper chegar — trocar este
 * componente e as variáveis --brand/--alarm no globals.css basta.
 */
export function BrandMark({ size = 26 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className="brand-mark"
    >
      <path
        d="M12 2.5c.6 3.2-.7 5-2.2 6.7C8.4 10.8 7 12.4 7 14.6A5.1 5.1 0 0 0 12.1 19.7a5.1 5.1 0 0 0 5-5.2c0-1.7-.8-3-1.7-4.3-.3 1-.9 1.8-1.8 2.3.4-3.3-.3-7-1.6-10Z"
        fill="var(--alarm)"
      />
      <path
        d="M12.1 19.7a3 3 0 0 1-3-3c0-1.2.7-2.1 1.4-3 .6-.8 1.3-1.6 1.6-2.7.9 1 2 2.4 2 4.1a2.9 2.9 0 0 1-2 4.6Z"
        fill="var(--alarm-2)"
      />
    </svg>
  );
}
