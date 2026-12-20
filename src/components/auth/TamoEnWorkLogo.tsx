interface TamoEnWorkLogoProps {
  className?: string;
}

export function TamoEnWorkLogo({ className = 'w-8 h-8' }: TamoEnWorkLogoProps) {
  return (
    <img
      src="/tamoenwork-mark.png"
      alt=""
      className={`object-contain ${className}`}
      aria-hidden="true"
    />
  );
}
