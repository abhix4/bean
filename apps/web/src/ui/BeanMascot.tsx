import mascot from '../assets/bean-mascot.svg';

export function BeanMascot({ size = 32 }: { size?: number }) {
  return (
    <img
      className="bean-mascot"
      src={mascot}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable={false}
    />
  );
}
