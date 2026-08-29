import OrderDetailClient from './OrderDetailClient';

interface Props {
    params: Promise<{ id: string; locale: string }>;
}

export default async function OrderDetailPage({ params }: Props) {
    const { id, locale } = await params;
    return <OrderDetailClient orderId={id} locale={locale} />;
}
