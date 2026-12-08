import Image from "next/image";
import Link from "next/link";

interface BrandLogoProps {
  href?: string;
  size?: "sm" | "md" | "lg";
  subtitle?: string;
  darkBg?: boolean;
  centered?: boolean;
}

function BrandWordmark({
  darkBg,
  sizeClass,
}: {
  darkBg: boolean;
  sizeClass: string;
}) {
  return (
    <span
      className={`${sizeClass} font-bold tracking-tight uppercase leading-none ${
        darkBg ? "text-white" : "text-[#080808]"
      }`}
    >
      NEW
      <span
        className={
          darkBg
            ? "inline-block bg-white text-[#CC0000] px-1.5 py-0.5 mx-0.5 rounded-[4px] border border-[#FFE4E6] shadow-sm leading-[0.9] align-baseline"
            : "text-[#F20D18]"
        }
      >
        Z
      </span>{" "}
      LABEL
    </span>
  );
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
      ? "h-12 w-12 sm:h-14 sm:w-14"
      : "h-11 w-11 sm:h-12 sm:w-12";

  const logoThumb = (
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
  );

  if (centered) {
    return (
      <Link
        href={href}
        className="inline-flex flex-col items-center text-center group shrink-0"
      >
        <div className="inline-flex items-center gap-3">
          {logoThumb}
          <BrandWordmark
            darkBg={darkBg}
            sizeClass="text-[22px] sm:text-3xl md:text-[34px]"
          />
        </div>
        {subtitle && (
          <span
            className={`mt-1.5 text-[10px] font-medium uppercase tracking-[0.14em] ${
              darkBg ? "text-neutral-200/85" : "text-[#595959]"
            }`}
          >
            {subtitle}
          </span>
        )}
      </Link>
    );
  }

  return (
    <Link href={href} className="inline-flex items-center gap-2.5 group shrink-0">
      {logoThumb}
      <div className="flex flex-col leading-none">
        <BrandWordmark darkBg={darkBg} sizeClass="text-base sm:text-xl" />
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
