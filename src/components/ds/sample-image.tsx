import { cn } from "cn";
import Image from "next/image";

export function SampleImage({
  src,
  alt,
  className,
  width = 800,
  height = 600,
}: {
  src: string;
  alt: string;
  className?: string;
  width?: number;
  height?: number;
}) {
  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      className={cn(className)}
    />
  );
}
