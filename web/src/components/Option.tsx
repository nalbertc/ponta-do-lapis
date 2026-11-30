import { OptionHTMLAttributes, ReactNode } from "react";

interface OptionProps extends OptionHTMLAttributes<HTMLOptionElement> {
  value: string;
  children: ReactNode;
}

function Option({ value, children, ...rest }: OptionProps) {
  return (
    <option className="" value={value} {...rest}>
      {children}
    </option>
  );
}

export { Option };
