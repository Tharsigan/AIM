import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
"inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-[color,background-color,border-color,box-shadow,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-700 dark:focus-visible:ring-navy-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0B0D12] disabled:pointer-events-none disabled:opacity-50 disabled:active:scale-100 cursor-pointer",  {
    variants: {
      variant: {
        default:
          "bg-navy-900 text-white hover:bg-navy-800 shadow-sm dark:bg-navy-500 dark:text-white dark:hover:bg-navy-400",
        destructive:
          "bg-red-600 text-white hover:bg-red-700 shadow-sm dark:bg-red-600 dark:hover:bg-red-500",
        outline:
          "border border-navy-200 bg-white text-navy-900 hover:bg-navy-50 hover:border-navy-300 dark:border-[#293140] dark:bg-[#1D2330] dark:text-[#F1F5F9] dark:hover:bg-[#252D3D] dark:hover:border-[#3A455B]",
        secondary:
          "bg-navy-100 text-navy-900 hover:bg-navy-200/80 dark:bg-[#1D2330] dark:text-[#F1F5F9] dark:hover:bg-[#252D3D]",
        ghost:
          "text-navy-700 hover:bg-navy-50 hover:text-navy-900 dark:text-[#A1AAB8] dark:hover:bg-[#1D2330] dark:hover:text-[#F1F5F9]",
        link: "text-navy-700 underline-offset-4 hover:underline dark:text-navy-300",
        whatsapp: "bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-12 rounded-xl px-6 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { buttonVariants };
