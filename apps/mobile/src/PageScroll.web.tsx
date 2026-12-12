import type { ReactNode } from "react";
import { ScrollView, type ScrollViewProps } from "react-native";

/**
 * Browser version of the app's scrolling page. Safari and Chrome already keep
 * a focused field above the keyboard, so a plain, momentum-scrolling page is
 * the smoothest option. Starting a drag closes the keyboard, like the app.
 */
export function PageScroll({
  children,
  onScrollBeginDrag,
  ...props
}: ScrollViewProps & { children?: ReactNode }) {
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      {...props}
      onScrollBeginDrag={(event) => {
        const active = globalThis.document?.activeElement;
        if (
          active instanceof HTMLElement &&
          /INPUT|TEXTAREA/.test(active.tagName)
        )
          active.blur();
        onScrollBeginDrag?.(event);
      }}
    >
      {children}
    </ScrollView>
  );
}
