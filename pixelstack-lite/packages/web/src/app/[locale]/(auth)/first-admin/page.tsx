import FirstAdminPage from './FirstAdminPage';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Create First Admin | PixelStack Lite',
  description: 'Create the first administrator account for your PixelStack Lite instance.',
};

export default function Page() {
  return <FirstAdminPage />;
}