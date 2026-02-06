type Props = React.ComponentPropsWithoutRef<"svg"> & {
  name: string;
  className?: string;
};

export function Icon({ name, className, ...props }: Props) {
  return (
    <svg aria-label={name} role="img" className={className} {...props}>
      <use href={`/icons.svg#${name}`} />
    </svg>
  );
}
