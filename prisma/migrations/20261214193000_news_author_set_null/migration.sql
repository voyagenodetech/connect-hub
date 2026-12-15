ALTER TABLE "news_posts" ALTER COLUMN "author_id" DROP NOT NULL;
ALTER TABLE "news_posts" DROP CONSTRAINT "news_posts_author_id_fkey";
ALTER TABLE "news_posts" ADD CONSTRAINT "news_posts_author_id_fkey"
  FOREIGN KEY ("author_id") REFERENCES "app_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
