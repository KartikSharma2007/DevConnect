from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('profiles', '0009_certification_issuer_domain'),
    ]

    operations = [
        migrations.AddConstraint(
            model_name='blockeduser',
            constraint=models.CheckConstraint(
                condition=~models.Q(blocker=models.F('blocked')),
                name='profiles_blockeduser_no_self_block',
            ),
        ),
    ]
