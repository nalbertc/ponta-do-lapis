declare module "react-br-bank-icons" {
  import * as React from "react";

  interface BankIconProps {
    bankId?: number;
    bankName?: string;
    size?: number;
    color?: string;
    borderRadius?: number;
    fallback?: boolean;
  }

  const BankIcon: React.FC<BankIconProps>;

  export default BankIcon;
}
