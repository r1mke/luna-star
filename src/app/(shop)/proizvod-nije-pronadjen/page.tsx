import { notFound } from "next/navigation";

/**
 * Target of the proxy rewrite for unknown products. The product page streams
 * and would answer 200; this page is prerendered, so its status is a real 404.
 */
export default function UnknownProductPage(): never {
  notFound();
}
