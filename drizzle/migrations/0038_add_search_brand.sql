ALTER TABLE public.searches ADD COLUMN brand text;
ALTER TABLE public.searches ADD CONSTRAINT searches_brand_length CHECK (brand IS NULL OR char_length(brand) <= 100);
COMMENT ON COLUMN public.searches.brand IS 'Optional brand explicitly requested by the buyr; never inferred from the title.';