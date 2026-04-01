"use client";

import { ClerkProvider } from "@clerk/nextjs";
import { ui } from "@clerk/ui";
import { dark } from "@clerk/ui/themes";
import { ThemeProvider, useTheme } from "./theme-provider";

function ClerkWithTheme({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();

  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  return (
    <ClerkProvider
      ui={ui}
      appearance={{
        theme: isDark ? dark : undefined,
      }}
    >
      {children}
    </ClerkProvider>
  );
}

const Providers = ({ children }: { children: React.ReactNode }) => {
  return (
    <ThemeProvider defaultTheme="dark">
      <ClerkWithTheme>{children}</ClerkWithTheme>
    </ThemeProvider>
  );
};

export default Providers;
