import {
  Zap,
  Eye,
  GitBranch,
  Code2,
  Layers,
  RefreshCw,
} from "lucide-react";

const features = [
  {
    icon: Zap,
    title: "AI Code Generation",
    description:
      "Describe what you want in plain English. VibeCode generates complete React apps with production-quality code.",
  },
  {
    icon: Eye,
    title: "Live Preview",
    description:
      "See your app update in real-time as the AI writes code. Powered by Sandpack for a fully isolated browser sandbox.",
  },
  {
    icon: Code2,
    title: "Monaco Editor",
    description:
      "The same editor that powers VS Code. Full syntax highlighting, IntelliSense, and multi-file support built in.",
  },
  {
    icon: GitBranch,
    title: "Version History",
    description:
      "Every AI generation creates a new version. Browse, compare, and restore any previous version instantly.",
  },
  {
    icon: Layers,
    title: "8 AI Models",
    description:
      "Choose from Claude, GPT-4o, Gemini, and DeepSeek. Switch models mid-project to get the best results.",
  },
  {
    icon: RefreshCw,
    title: "Iterative Building",
    description:
      "Chat with the AI to refine your app. Each message builds on the previous version with full context.",
  },
];

export const Features = () => {
  return (
    <section id="features" className="py-24 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="text-center space-y-4 mb-16">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
            Everything you need to build fast
          </h2>
          <p className="text-muted-foreground text-lg max-w-xl mx-auto">
            A complete AI coding environment — from idea to working app in
            minutes.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="group relative rounded-xl border border-border/50 bg-card/50 p-6 hover:border-border hover:bg-card transition-all duration-200"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <feature.icon className="h-4.5 w-4.5" />
                </div>
                <h3 className="font-semibold">{feature.title}</h3>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
