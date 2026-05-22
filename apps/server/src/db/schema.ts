// TODO: create schema
import { integer, text, pgSchema } from "drizzle-orm/pg-core";

const Userschema = pgSchema("users");
const UserPosts = pgSchema("user_posts");

export const user = Userschema.table("users", {
  id: integer("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  password: text("password").notNull(),
});

export const userPosts = UserPosts.table("user_posts", {
  id: integer("id").primaryKey(),
  userId: integer("user_id").notNull(),
  postId: integer("post_id").notNull(),
  // convert the image into base64 string
  image: text("image"),
});
