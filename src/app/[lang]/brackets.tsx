// Emerald corner marks for hero cards (Footy-TN's sign-in card). Parent must be `relative`.
export function Brackets() {
  const corner = "pointer-events-none absolute size-4 border-brand";
  return (
    <span aria-hidden>
      <span className={`${corner} start-3 top-3 border-s-2 border-t-2`} />
      <span className={`${corner} end-3 top-3 border-e-2 border-t-2`} />
      <span className={`${corner} start-3 bottom-3 border-s-2 border-b-2`} />
      <span className={`${corner} end-3 bottom-3 border-e-2 border-b-2`} />
    </span>
  );
}
