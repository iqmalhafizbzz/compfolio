/** The slice of `nav` that client components receive (titles, names, status only). */
export type NavSlice = {
  layer: string;
  label: string;
  items: { name: string; title: string; status: string }[];
}[];
