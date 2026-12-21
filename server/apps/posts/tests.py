from django.test import TestCase
from django.contrib.auth import get_user_model
from .models import Post, Comment, Like
from apps.profiles.models import Skill
from django.contrib.contenttypes.models import ContentType

User = get_user_model()


class PostModelTest(TestCase):
    def setUp(self):
        self.author = User.objects.create_user(
            username='author',
            email='author@example.com',
            password='testpass123'
        )

    def test_post_creation(self):
        post = Post.objects.create(
            author=self.author,
            content='This is a test post.',
            post_type='technical'
        )
        self.assertEqual(post.author, self.author)
        self.assertEqual(post.content, 'This is a test post.')
        self.assertEqual(post.post_type, 'technical')
        self.assertIsNotNone(post.created_at)
        self.assertIsNotNone(post.updated_at)

    def test_post_str_representation(self):
        post = Post.objects.create(
            author=self.author,
            content='This is a test post.'
        )
        expected_str = f"Post by {self.author.username} at {post.created_at}"
        self.assertEqual(str(post), expected_str)

    def test_post_post_type_choices(self):
        post = Post.objects.create(
            author=self.author,
            content='This is a test post.'
        )
        # Test default post_type (blank)
        self.assertEqual(post.post_type, '')

        # Test all post_type choices
        for post_type_choice, _ in Post.POST_TYPES:
            post.post_type = post_type_choice
            post.save()
            self.assertEqual(post.post_type, post_type_choice)

    def test_post_image_field(self):
        post = Post.objects.create(
            author=self.author,
            content='This is a test post.'
        )
        # Image field can be null and blank; when not set, it's falsy
        self.assertFalse(post.image)

        # We cannot easily test image upload in unit tests without mocking,
        # but we can test that the field exists and is nullable.

    def test_post_generic_foreign_key(self):
        post = Post.objects.create(
            author=self.author,
            content='This is a test post.'
        )
        # Initially, target is null
        self.assertIsNone(post.target_content_type)
        self.assertIsNone(post.target_object_id)
        self.assertIsNone(post.target)

        # Now set a target (for example, a Skill)
        skill = Skill.objects.create(name='Python', category='backend')
        post.target_content_type = ContentType.objects.get_for_model(skill)
        post.target_object_id = skill.id
        post.save()

        # Refresh from db
        post.refresh_from_db()
        self.assertEqual(post.target, skill)
        self.assertEqual(post.target_content_type, ContentType.objects.get_for_model(skill))
        self.assertEqual(post.target_object_id, skill.id)


class CommentModelTest(TestCase):
    def setUp(self):
        self.author = User.objects.create_user(
            username='author',
            email='author@example.com',
            password='testpass123'
        )
        self.post = Post.objects.create(
            author=self.author,
            content='This is a test post.'
        )

    def test_comment_creation(self):
        comment = Comment.objects.create(
            post=self.post,
            author=self.author,
            content='This is a test comment.'
        )
        self.assertEqual(comment.post, self.post)
        self.assertEqual(comment.author, self.author)
        self.assertEqual(comment.content, 'This is a test comment.')
        self.assertIsNotNone(comment.created_at)
        self.assertIsNotNone(comment.updated_at)

    def test_comment_str_representation(self):
        comment = Comment.objects.create(
            post=self.post,
            author=self.author,
            content='This is a test comment.'
        )
        expected_str = f"Comment by {self.author.username} on {self.post.id}"
        self.assertEqual(str(comment), expected_str)

    def test_comment_relationships(self):
        comment = Comment.objects.create(
            post=self.post,
            author=self.author,
            content='This is a test comment.'
        )
        # Check reverse relationships
        self.assertIn(comment, self.post.comments.all())
        self.assertIn(comment, self.author.post_comments.all())


class LikeModelTest(TestCase):
    def setUp(self):
        self.author = User.objects.create_user(
            username='author',
            email='author@example.com',
            password='testpass123'
        )
        self.post = Post.objects.create(
            author=self.author,
            content='This is a test post.'
        )
        self.user = User.objects.create_user(
            username='user',
            email='user@example.com',
            password='testpass123'
        )

    def test_like_creation(self):
        like = Like.objects.create(
            post=self.post,
            user=self.user
        )
        self.assertEqual(like.post, self.post)
        self.assertEqual(like.user, self.user)
        self.assertIsNotNone(like.created_at)

    def test_like_str_representation(self):
        like = Like.objects.create(
            post=self.post,
            user=self.user
        )
        expected_str = f"{self.user.username} likes {self.post.id}"
        self.assertEqual(str(like), expected_str)

    def test_like_unique_together(self):
        Like.objects.create(
            post=self.post,
            user=self.user
        )
        # Trying to create another Like with same post and user should fail
        with self.assertRaises(Exception):
            Like.objects.create(
                post=self.post,
                user=self.user
            )

    def test_like_relationships(self):
        like = Like.objects.create(
            post=self.post,
            user=self.user
        )
        # Check reverse relationships
        self.assertIn(like, self.post.post_likes.all())
        self.assertIn(like, self.user.post_likes.all())


class PostMethodsTest(TestCase):
    def setUp(self):
        self.author = User.objects.create_user(
            username='author',
            email='author@example.com',
            password='testpass123'
        )
        self.post = Post.objects.create(
            author=self.author,
            content='This is a test post.'
        )

    def test_post_comments_count(self):
        self.assertEqual(self.post.comments.count(), 0)

        comment = Comment.objects.create(
            post=self.post,
            author=self.author,
            content='This is a test comment.'
        )
        self.assertEqual(self.post.comments.count(), 1)

    def test_post_likes_count(self):
        self.assertEqual(self.post.post_likes.count(), 0)

        user = User.objects.create_user(
            username='user',
            email='user@example.com',
            password='testpass123'
        )
        Like.objects.create(
            post=self.post,
            user=user
        )
        self.assertEqual(self.post.post_likes.count(), 1)
