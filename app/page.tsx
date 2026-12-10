import { Home } from "@/components/Home";
import { getMeta } from "@/lib/data";

export default function Page() {
  const m = getMeta();
  return <Home meta={{ generated: m.generated, fixtures: m.fixtures }} />;
}
