import Image from "next/image";
import Link from "next/link";

interface BrandLogoProps {
  href?: string;
  size?: "sm" | "md" | "lg";
  subtitle?: string;
  darkBg?: boolean;
  centered?: boolean;
}

export function BrandLogo({
  href = "/en",
  size = "md",
  subtitle,
  darkBg = false,
  centered = false,
}: BrandLogoProps) {
  const boxSize =
    size === "sm"
      ? "h-10 w-10"
      : size === "lg"
      ? "h-14 w-14 sm:h-16 sm:w-16"
      : "h-12 w-12 sm:h-14 sm:w-14";

  if (centered) {
    return (
      <Link
        href={href}
        className="inline-flex flex-col items-center text-center group shrink-0"
      >
        <div className="inline-flex items-center gap-3.5">
          <div
            className={`${boxSize} relative shrink-0 overflow-hidden rounded-md bg-[#000000] ring-1 ${
              darkBg ? "ring-white/20" : "ring-black/15"
            }`}
          >
            <Image
              src="/images/newzlabel-logo.jpg"
              alt="NEWZ LABEL official logo"
              fill
              sizes="64px"
              className="object-contain"
              priority
            />
          </div>
          <span
            className={`text-[26px] sm:text-4xl md:text-5xl font-black tracking-tight uppercase leading-none ${
              darkBg ? "text-white" : "text-[#080808]"
            }`}
          >
            NEW<span
              className={
                darkBg
                  ? "inline-block bg-white text-[#CC0000] px-1.5 sm:px-2 py-0.5 mx-0.5 rounded-[4px] border border-[#FFE4E6] shadow-[0_2px_10px_rgba(0,0,0,0.45)] leading-[0.9] align-baseline"
                  : "text-[#F20D18]"
              }
            >
              Z
            </span>{" "}
            LABEL
          </span>
        </div>
        {subtitle && (
          <span
            className={`mt-2 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.2em] ${
              darkBg ? "text-neutral-300" : "text-[#595959]"
            }`}
          >
            {subtitle}
          </span>
        )}
      </Link>
    );
  }

  return (
    <Link href={href} className="inline-flex items-center gap-3 group shrink-0">
      <div
        className={`${boxSize} relative shrink-0 overflow-hidden rounded-md bg-[#000000] ring-1 ${
          darkBg ? "ring-white/20" : "ring-black/15"
        }`}
      >
        <Image
          src="/images/newzlabel-logo.jpg"
          alt="NEWZ LABEL official logo"
          fill
          sizes="64px"
          className="object-contain"
          priority
        />
      </div>
      <div className="flex flex-col leading-none">
        <span
          className={`text-lg sm:text-2xl font-black tracking-tight uppercase leading-none ${
            darkBg ? "text-white" : "text-[#080808]"
          }`}
        >
          NEW<span
            className={
              darkBg
                ? "inline-block bg-white text-[#CC0000] px-1.5 py-0.5 mx-0.5 rounded-[3px] border border-[#FFE4E6] shadow-sm leading-[0.9] align-baseline"
                : "text-[#F20D18]"
            }
          >
            Z
          </span>{" "}
          LABEL
        </span>
        {subtitle && (
          <span
            className={`mt-1 text-[11px] font-medium tracking-wide ${
              darkBg ? "text-neutral-300" : "text-[#707070]"
            }`}
          >
            {subtitle}
          </span>
        )}
      </div>
    </Link>
  );
}
