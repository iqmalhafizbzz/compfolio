/** The slice of `nav` that client components receive (titles, names, status only). */
export type NavSlice = {
  /** The layer for fixed groups, the section id for user sections. */
  id: string;
  layer: string;
  label: string;
  items: { name: string; title: string; status: string }[];
}[];
