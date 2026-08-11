"use client";

import React from "react";
import { useLocale } from "next-intl";
import {
  Calendar,
  Clock,
  FileText,
  Tag,
  DownloadSimple,
  Check,
  X,
} from "@phosphor-icons/react";
import type { ProductAttribute, AttributeValue } from "@/shared/types/product";

/**
 * Attribute types that are informational only — never variant selectors.
 * Rendered as rich, type-aware rows in this panel.
 */
const INFO_TYPES = new Set([
  "DATE",
  "DATE-TIME",
  "FILE",
  "PLAIN-TEXT",
  "RICH-TEXT",
  "REFERENCE",
  "REFERENCES",
  "SINGLE-REFERENCE",
]);

function typeIcon(type: string): typeof Tag {
  switch (type.toUpperCase()) {
    case "DATE":
      return Calendar;
    case "DATE-TIME":
      return Clock;
    case "FILE":
    case "PLAIN-TEXT":
    case "RICH-TEXT":
      return FileText;
    default:
      return Tag;
  }
}

function formatDate(locale: string, value: string): string {
  const d = new Date(value);
  if (isNaN(d.getTime())) return value;
  try {
    return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
      dateStyle: "medium",
    }).format(d);
  } catch {
    return value;
  }
}

function formatDateTime(locale: string, value: string): string {
  const d = new Date(value);
  if (isNaN(d.getTime())) return value;
  try {
    return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(d);
  } catch {
    return value;
  }
}

function RichBlocks({ rich }: { rich: unknown }) {
  const blocks = (rich as any)?.blocks || [];
  if (!blocks.length) return null;

  return (
    <div className="space-y-1 text-sm text-gray-700 dark:text-[#BDBDBD]">
      {blocks.map((block: any, i: number) => {
        switch (block.type) {
          case "paragraph":
            return <p key={i}>{block.data?.text}</p>;
          case "header":
            return (
              <p key={i} className="font-semibold text-gray-800 dark:text-[#E6E6E6]">
                {block.data?.text}
              </p>
            );
          case "list":
            return (
              <ul key={i} className="list-disc pl-4 space-y-0.5">
                {(block.data?.items || []).map((item: string, j: number) => (
                  <li key={j}>{item}</li>
                ))}
              </ul>
            );
          case "quote":
            return (
              <blockquote
                key={i}
                className="border-r-2 border-purple-500 pr-3 italic"
              >
                {block.data?.text}
              </blockquote>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}

function ValuePill({
  attr,
  value,
  locale,
}: {
  attr: ProductAttribute;
  value: AttributeValue;
  locale: string;
}) {
  const type = String(attr.type || "").toUpperCase();

  if (type === "SWATCH") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm text-gray-700 dark:text-[#E6E6E6]">
        <span
          className="w-5 h-5 rounded-full border border-black/10 dark:border-white/20 overflow-hidden shrink-0"
          style={{ backgroundColor: value.value || "#e5e7eb" }}
        >
          {value.fileUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={value.fileUrl}
              alt={value.name}
              className="w-full h-full object-cover"
            />
          )}
        </span>
        {value.name}
      </span>
    );
  }

  if (type === "FILE") {
    if (value.fileUrl) {
      return (
        <span className="inline-flex items-center gap-2">
          <span className="w-10 h-10 rounded-lg border border-gray-200 dark:border-white/10 overflow-hidden shrink-0 bg-gray-50 dark:bg-[#0c0c0e]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={value.fileUrl}
              alt={value.name}
              className="w-full h-full object-cover"
            />
          </span>
          <a
            href={value.fileUrl}
            download
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-purple-600 dark:text-[#C084FC] hover:underline"
          >
            <DownloadSimple size={14} />
            {value.name}
          </a>
        </span>
      );
    }
    return <span className="text-sm text-gray-700 dark:text-[#BDBDBD]">{value.name}</span>;
  }

  if (type === "DATE") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-800 dark:text-[#E6E6E6] bg-purple-50 dark:bg-purple-500/10 border border-purple-100 dark:border-purple-500/20 px-2.5 py-1 rounded-lg">
        <Calendar size={14} className="text-purple-500" />
        {formatDate(locale, value.dateTime || value.name)}
      </span>
    );
  }

  if (type === "DATE-TIME") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-800 dark:text-[#E6E6E6] bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20 px-2.5 py-1 rounded-lg">
        <Clock size={14} className="text-indigo-500" />
        {formatDateTime(locale, value.dateTime || value.name)}
      </span>
    );
  }

  if (type === "BOOLEAN") {
    const truthy = value.boolean === true;
    return (
      <span
        className={`inline-flex items-center gap-1 text-sm font-medium px-2.5 py-1 rounded-lg border ${
          truthy
            ? "text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-100 dark:border-emerald-500/20"
            : "text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-500/10 border-red-100 dark:border-red-500/20"
        }`}
      >
        {truthy ? <Check size={14} /> : <X size={14} />}
        {value.name}
      </span>
    );
  }

  if (type === "NUMERIC") {
    return (
      <span className="inline-flex items-baseline gap-1 text-sm font-medium text-gray-800 dark:text-[#E6E6E6]">
        {value.numeric ?? value.name}
        {attr.unit && (
          <span className="text-xs text-gray-400 dark:text-[#9CA3AF]">
            {attr.unit}
          </span>
        )}
      </span>
    );
  }

  if (type === "RICH-TEXT") {
    return <RichBlocks rich={value.rich} />;
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-gray-700 dark:text-[#BDBDBD]">
      {value.name}
    </span>
  );
}

/**
 * ProductAttributeDetails
 *
 * Enterprise, type-aware display of the informational attributes (date,
 * date-time, file, rich-text, plain-text, references) of the selected
 * variant. Selection-capable attributes (swatch, dropdown, boolean,
 * multiselect, numeric) are rendered by VariantSelectorButtons instead.
 */
const ProductAttributeDetails: React.FC<{
  attributes?: ProductAttribute[];
}> = ({ attributes }) => {
  const locale = useLocale();

  const list = (attributes || []).filter(
    (a) =>
      a.values?.length && INFO_TYPES.has(String(a.type || "").toUpperCase())
  );

  if (!list.length) return null;

  return (
    <div className="rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#141419] overflow-hidden">
      <div className="divide-y divide-gray-100 dark:divide-white/5">
        {list.map((attr) => {
          const IconComp = typeIcon(attr.type || "");
          return (
            <div
              key={attr.slug}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 dark:text-[#9CA3AF]">
                <IconComp size={14} className="shrink-0" />
                {attr.name}
              </div>
              <div className="flex flex-wrap gap-2 justify-end">
                {attr.values.map((v) => (
                  <ValuePill key={v.id} attr={attr} value={v} locale={locale} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ProductAttributeDetails;
