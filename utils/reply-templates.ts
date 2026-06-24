export interface ReplyTemplate {
  title: string;
  text: string;
}

export interface TemplateCategory {
  label: string;
  icon: string;
  templates: ReplyTemplate[];
}
