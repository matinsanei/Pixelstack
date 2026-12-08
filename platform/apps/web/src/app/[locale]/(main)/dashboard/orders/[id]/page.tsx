import OrderDetailClient from './OrderDetailClient';
import { DashboardLayoutClient } from '../../dashboard-layout.client';

interface Props {
    params: Promise<{ id: string; locale: string }>;
}

export default async function OrderDetailPage({ params }: Props) {
    const { id, locale } = await params;
    return (
        <DashboardLayoutClient>
            <div className="w-full max-w-[1600px] mx-auto pb-20 lg:pt-24 lg:pb-8">
                <OrderDetailClient orderId={id} locale={locale} />
            </div>
        </DashboardLayoutClient>
    );
}
