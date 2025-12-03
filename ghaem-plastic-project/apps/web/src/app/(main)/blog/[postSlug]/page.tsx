import React from 'react';
import Image from 'next/image';
import type { Metadata } from 'next';

import { getPostBySlug, BlogPost } from '@/services/blog.api.service';
import { getStrapiMediaUrl } from '../../../../lib/strapi';
import PostContent from './PostContent';

// Server-side pages should use the internal STRAPI_API_URL (set in server env / docker)
// No hardcoded localhost fallbacks here — rely on env configuration.
// getStrapiMediaUrl will resolve to process.env.STRAPI_API_URL on the server.
const FALLBACK_IMAGE = '/images/fallback-blog.jpg'; // مسیر تصویر پیش‌فرض خود را وارد کنید

// ✅ ۱. تعریف یک اینترفیس مشخص برای Props جهت خوانایی و استفاده مجدد
interface PostPageProps {
  params: Promise<{
    postSlug: string;
  }>;
}

// ✅ ۲. اضافه کردن تابع generateMetadata برای سئو داینامیک
// این تابع در سمت سرور اجرا شده و متادیتای صفحه را بر اساس اطلاعات پست تنظیم می‌کند.
export async function generateMetadata({ params }: PostPageProps): Promise<Metadata> {
  const { postSlug } = await params;
  const post = await getPostBySlug(postSlug);

  if (!post) {
    return {
      title: 'مقاله یافت نشد',
    };
  }

  return {
    title: post.title,
    description: post.excerpt || 'خلاصه این مقاله موجود نیست.', // از خلاصه پست برای توضیحات استفاده می‌کنیم
    openGraph: {
      title: post.title,
      description: post.excerpt || '',
      images: [
        {
          url: post.imageUrl
            ? (post.imageUrl.startsWith('/') ? (getStrapiMediaUrl(post.imageUrl) || FALLBACK_IMAGE) : post.imageUrl)
            : FALLBACK_IMAGE,
          width: 1200,
          height: 630,
        },
      ],
    },
  };
}


// ✅ ۳. استفاده از اینترفیس PostPageProps در کامپوننت اصلی
const SinglePostPage = async ({ params }: PostPageProps) => {
  const { postSlug } = await params;
  const post: BlogPost | null = await getPostBySlug(postSlug);

  if (!post) {
    return <div className="text-center py-20 text-red-600">مقاله مورد نظر یافت نشد.</div>;
  }

  // ✅ ۴. منطق مربوط به تصویر شاخص با در نظر گرفتن تصویر پیش‌فرض
  const featureImageUrl = post.imageUrl
    ? (post.imageUrl.startsWith('/') ? (getStrapiMediaUrl(post.imageUrl) || FALLBACK_IMAGE) : post.imageUrl)
    : FALLBACK_IMAGE;

  // منطق پردازش محتوا (بدون تغییر)
  const content = post.content || '';
  const isFencedHtml = content.match(/^\s*```(?:html)?\s*\n(.*?)\n\s*```\s*$/s);

  return (
    <div className="bg-white py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <header>
          <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight">{post.title}</h1>
          <div className="mt-4 flex items-center text-sm text-gray-500">
            <span>توسط {post.author?.name || 'نویسنده ناشناس'}</span>
            <span className="mx-2">&middot;</span>
            <time>{new Date(post.createdAt).toLocaleDateString('fa-IR')}</time>
          </div>
        </header>

        <div className="mt-8 relative w-full aspect-[16/9] rounded-lg shadow-lg overflow-hidden">
          <Image
            src={featureImageUrl}
            alt={post.title || 'Featured image'}
            fill
            style={{ objectFit: 'cover' }}
            sizes="(max-width: 768px) 100vw, 768px"
            priority // تصویر اصلی صفحه است، پس با اولویت بالا لود شود
          />
        </div>

        <div className="mt-8 prose prose-lg max-w-none">
          <PostContent
            content={content}
            isFencedHtml={!!isFencedHtml}
            htmlContent={isFencedHtml ? isFencedHtml[1] : ''}
          />
        </div>
      </div>
    </div>
  );
};

export default SinglePostPage;