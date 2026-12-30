import type { ButtonHTMLAttributes } from "react";
import css from "./Button.module.css";
import { cx } from "./cx";
import { Icon, type IconName } from "./Icon";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: "sticky" | "sage" | "coral" | "plain" | "danger";
  icon?: IconName;
}
export function Button({ tone = "sticky", icon, className, children, type = "button", ...rest }: Props) {
  return (
    <button type={type} className={cx(css.button, css[tone], className)} {...rest}>
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  );
}

export function IconButton({ icon, label, className, ...rest }: Omit<Props, "tone" | "children"> & { icon: IconName; label: string }) {
  return (
    <button type="button" aria-label={label} title={label} className={cx(css.icon, className)} {...rest}>
      <Icon name={icon} />
    </button>
  );
}
