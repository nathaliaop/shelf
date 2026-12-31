import type { ButtonHTMLAttributes } from "react";
import css from "./Button.module.css";
import { cx } from "./cx";
import { Icon, type IconName } from "./Icon";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: "sticky" | "sage" | "coral" | "plain" | "danger";
  icon?: IconName;
  /** Something new is behind it. The words are for who cannot see the dot. */
  dot?: string | undefined;
}
export function Button({ tone = "sticky", icon, dot, className, children, type = "button", ...rest }: Props) {
  return (
    <button type={type} className={cx(css.button, css[tone], className)} aria-description={dot} {...rest}>
      {icon && <Icon name={icon} size={18} />}
      {children}
      {dot && <i className={css.dot} aria-hidden="true" />}
    </button>
  );
}

export function IconButton({ icon, label, dot, className, ...rest }: Omit<Props, "tone" | "children"> & { icon: IconName; label: string }) {
  return (
    <button type="button" aria-label={label} title={label} className={cx(css.icon, className)} aria-description={dot} {...rest}>
      <Icon name={icon} />
      {dot && <i className={css.dot} aria-hidden="true" />}
    </button>
  );
}
