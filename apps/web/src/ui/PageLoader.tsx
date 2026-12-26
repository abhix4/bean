export function PageLoader({
  label,
  inline = false,
}: {
  label: string;
  inline?: boolean;
}) {
  return (
    <div
      className={inline ? 'page-loader page-loader-inline' : 'page-loader'}
      role="status"
      aria-label={label}
    />
  );
}
