import type { ReactNode } from "react";
import { TextInput, type ScrollViewProps } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

/**
 * The one scrolling page used across the app.
 *
 * - Keyboard handling is native (react-native-keyboard-controller), which
 *   works with Android's edge-to-edge layout; the built-in
 *   KeyboardAvoidingView does not and makes pages jump.
 * - Android keeps scrolling back to a focused text box whenever the layout
 *   changes, which feels like the page "fights" the finger, especially with a
 *   hardware keyboard (as on an emulator). Starting a drag lets go of the
 *   focused box, so the page stays where the customer puts it.
 */
export function PageScroll({
  children,
  onScrollBeginDrag,
  ...props
}: ScrollViewProps & { children?: ReactNode }) {
  return (
    <KeyboardAwareScrollView
      bottomOffset={24}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      overScrollMode="never"
      showsVerticalScrollIndicator={false}
      {...props}
      onScrollBeginDrag={(event) => {
        TextInput.State.currentlyFocusedInput()?.blur();
        onScrollBeginDrag?.(event);
      }}
    >
      {children}
    </KeyboardAwareScrollView>
  );
}
