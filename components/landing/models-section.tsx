import { Badge } from "@/components/ui/badge";

const models = [
  {
    name: "Claude Sonnet 4.5",
    provider: "Anthropic",
    tag: "Best quality",
    color: "bg-orange-500/10 text-orange-400 border-orange-500/20",
  },
  {
    name: "Claude 3.5 Sonnet",
    provider: "Anthropic",
    tag: "Reliable",
    color: "bg-orange-500/10 text-orange-400 border-orange-500/20",
  },
  {
    name: "GPT-4o",
    provider: "OpenAI",
    tag: "Versatile",
    color: "bg-green-500/10 text-green-400 border-green-500/20",
  },
  {
    name: "GPT-4o Mini",
    provider: "OpenAI",
    tag: "Fast",
    color: "bg-green-500/10 text-green-400 border-green-500/20",
  },
  {
    name: "Gemini 2.0 Flash",
    provider: "Google",
    tag: "Blazing fast",
    color: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  },
  {
    name: "Gemini 1.5 Pro",
    provider: "Google",
    tag: "Long context",
    color: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  },
  {
    name: "DeepSeek V3",
    provider: "DeepSeek",
    tag: "Open source",
    color: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  },
  {
    name: "DeepSeek R1",
    provider: "DeepSeek",
    tag: "Reasoning",
    color: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  },
];

export const ModelsSection = () => {
  return (
    <section id="models" className="py-24 px-4 border-t border-border/40">
      <div className="max-w-4xl mx-auto text-center space-y-12">
        <div className="space-y-4">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
            8 world-class AI models
          </h2>
          <p className="text-muted-foreground text-lg">
            Switch between models anytime. Use the best tool for each task.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {models.map((model) => (
            <div
              key={model.name}
              className="rounded-xl border border-border/50 bg-card/40 p-4 text-left space-y-2 hover:border-border hover:bg-card transition-all duration-150"
            >
              <p className="font-medium text-sm leading-tight">{model.name}</p>
              <p className="text-xs text-muted-foreground">{model.provider}</p>
              <Badge
                variant="outline"
                className={`text-xs ${model.color}`}
              >
                {model.tag}
              </Badge>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
