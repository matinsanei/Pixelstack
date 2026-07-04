import CategoryCard, { type CategoryCardProps } from './CategoryCard';

interface CardShowcaseProps {
  Card: CategoryCardProps[];
}

const CardShowcase: React.FC<CardShowcaseProps> = ({ Card }) => {
  if (!Card || Card.length === 0) return null;

  return (
    <section className="w-full py-6 sm:py-8">
      <div className="container mx-auto px-3 sm:px-4">
        {/* Mobile: 1 col | Tablet: 2 cols | Desktop: 3 cols */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 md:gap-5 lg:gap-6">
          {Card.map((card) => (
            <CategoryCard key={card.id} {...card} />
          ))}
        </div>
      </div>
    </section>
  );
};

export default CardShowcase;
