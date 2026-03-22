
import React, { useState } from "react";

const faqs = [
  {
    question: "How can I place an order?",
    answer:
      "To place an order, add the desired product to your cart and follow the checkout process.",
    category: "Orders",
  },
  {
    question: "Do I need an account to place an order?",
    answer:
      "No, you can complete your purchase as a guest. However, creating an account provides additional features such as order tracking.",
    category: "Orders",
  },
  {
    question: "How do I apply a discount code?",
    answer:
      "During checkout, enter your discount code in the designated field and click apply.",
    category: "Orders",
  },
  {
    question: "Can I cancel my order?",
    answer:
      "Yes, you can cancel your order before it is shipped through your user panel or by contacting support.",
    category: "Orders",
  },
  {
    question: "How can I receive my invoice?",
    answer:
      "Your invoice will be sent to your email after the order is placed and can also be downloaded from your user panel.",
    category: "Orders",
  },
  {
    question: "How long does shipping take?",
    answer:
      "Orders are typically delivered within 3 to 5 business days.",
    category: "Shipping",
  },
  {
    question: "How much does shipping cost?",
    answer:
      "Shipping costs depend on the package weight and destination and will be displayed during checkout.",
    category: "Shipping",
  },
  {
    question: "Do you offer free shipping?",
    answer:
      "Yes, free shipping is available for orders above 500,000 Tomans.",
    category: "Shipping",
  },
  {
    question: "How can I track my order?",
    answer:
      "You can track your order using the tracking code provided after shipment on the postal service website.",
    category: "Shipping",
  },
  {
    question: "Is same-day delivery available?",
    answer:
      "Same-day delivery may be available for certain cities and specific orders with prior coordination.",
    category: "Shipping",
  },
  {
    question: "Can I return a product?",
    answer:
      "Yes, you can return a product within 7 days of receiving it according to the website’s return policy.",
    category: "Returns",
  },
  {
    question: "Who pays for the return shipping?",
    answer:
      "If the product is defective, we cover the return shipping cost. Otherwise, the customer is responsible.",
    category: "Returns",
  },
  {
    question: "How do I submit a return request?",
    answer:
      "You can submit a return request through your user panel or by contacting customer support.",
    category: "Returns",
  },
  {
    question: "Which products cannot be returned?",
    answer:
      "Hygienic and personal care products cannot be returned for health and safety reasons.",
    category: "Returns",
  },
  {
    question: "How long does it take to process a return request?",
    answer:
      "Return requests are reviewed within 48 hours and the result will be communicated to you.",
    category: "Returns",
  },
  {
    question: "How can I contact support?",
    answer:
      "You can reach us through the contact page or via email at support@example.com.",
    category: "Support",
  },
  {
    question: "What are the support working hours?",
    answer:
      "Customer support is available daily from 9 AM to 9 PM.",
    category: "Support",
  },
  {
    question: "Do you offer live chat support?",
    answer:
      "Yes, live chat is available on the website from 10 AM to 8 PM.",
    category: "Support",
  },
  {
    question: "How can I file a complaint?",
    answer:
      "You can submit your complaint through the contact page form or by calling our support line.",
    category: "Support",
  },
  {
    question: "Do you provide phone support?",
    answer:
      "Yes, the support phone number is listed on the contact page.",
    category: "Support",
  },
];

const FaqItem = ({ faq }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="bg-white rounded-lg shadow-md p-6 mb-4 transition-all duration-300 hover:shadow-lg">
      <button
        className="w-full text-left flex justify-between items-center focus:outline-none"
        onClick={() => setIsOpen(!isOpen)}
      >
        <h3 className="text-lg font-bold text-gray-900">{faq.question}</h3>
        <span className="text-2xl text-gray-500">{isOpen ? "−" : "+"}</span>
      </button>

      <div
        className={`mt-2 text-base text-gray-600 overflow-hidden transition-all duration-300 ${
          isOpen ? "max-h-96 opacity-100" : "max-h-0 opacity-0"
        }`}
      >
        <p>{faq.answer}</p>
      </div>
    </div>
  );
};

const FaqPage = () => {
  const [selectedCategory, setSelectedCategory] = useState("All");

  const categories = ["All", "Orders", "Shipping", "Returns", "Support"];

  const filteredFaqs =
    selectedCategory === "All"
      ? faqs
      : faqs.filter((faq) => faq.category === selectedCategory);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12" dir="ltr">
      <div className="text-center">
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-gray-900">
          Frequently Asked Questions
        </h1>

        <p className="mt-4 text-xl text-gray-600">
          Here you can find answers to the most common questions.
        </p>
      </div>

      <div className="mt-8 flex flex-wrap justify-center gap-2">
        {categories.map((category) => (
          <button
            key={category}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors duration-200 ${
              selectedCategory === category
                ? "bg-indigo-600 text-white"
                : "bg-gray-200 text-gray-700 hover:bg-gray-300"
            }`}
            onClick={() => setSelectedCategory(category)}
          >
            {category}
          </button>
        ))}
      </div>

      <div className="mt-10 space-y-4">
        {filteredFaqs.length > 0 ? (
          filteredFaqs.map((faq, index) => (
            <FaqItem key={index} faq={faq} />
          ))
        ) : (
          <p className="text-center text-gray-600">
            No questions were found in this category.
          </p>
        )}
      </div>
    </div>
  );
};

export default FaqPage;