/** Plain checkboxes sharing one field name; submits one value per tick. */
export function CheckList({ name, label, items, checked }: { name: string; label: string; items: { id: string; label: string }[]; checked: string[] }) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <label key={item.id} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border-strong px-3 has-checked:border-primary has-checked:bg-primary-soft">
            <input type="checkbox" name={name} value={item.id} defaultChecked={checked.includes(item.id)} className="size-5" />
            <bdi>{item.label}</bdi>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
