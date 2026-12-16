import React from "react";
import { View } from "react-native";
import { s } from "../../theme/styles";
import { money } from "../../utils/pricing";
import { CardBox } from "../common/Card";
import { T } from "../common/Typography";

// Summarise the cart subtotal, delivery fee and total using amounts in cents.
export function Summary({
  subtotal,
  fee,
  children,
}: React.PropsWithChildren<{ subtotal: number; fee: number }>) {
  return (
    <CardBox>
      <T accessibilityRole="header" weight="display" style={{ fontSize: 28, letterSpacing: 0.5 }}>
        Order summary
      </T>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <T style={s.muted}>Subtotal</T>
        <T>{money(subtotal)}</T>
      </View>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <T style={s.muted}>Delivery</T>
        <T>{money(fee)}</T>
      </View>
      <View style={s.line} />
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <T weight="semi">Total</T>
        <T weight="bold" style={{ fontSize: 26 }}>
          {money(subtotal + fee)}
        </T>
      </View>
      {children}
    </CardBox>
  );
}
