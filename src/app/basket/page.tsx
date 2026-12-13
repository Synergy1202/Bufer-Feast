import type { Metadata } from "next";
import { Basket } from "./basket";

export const metadata: Metadata = {
  title: "Cart",
};

export default function BasketPage() {
  return <Basket />;
}
