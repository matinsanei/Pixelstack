export interface FAQ {
  id: string;
  question: string;
  answer: string;
  category: string;
  tags: string[];
}

export interface Category {
  id: string;
  name: string;
  icon: string;
}

export interface FAQData {
  categories: Category[];
  faqs: FAQ[];
}
