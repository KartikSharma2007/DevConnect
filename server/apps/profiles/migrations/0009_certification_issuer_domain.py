from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('profiles', '0008_experience_education_domains'),
    ]

    operations = [
        migrations.AddField(
            model_name='certification',
            name='issuer_domain',
            field=models.CharField(blank=True, help_text='Issuer website domain, used to show its logo', max_length=120),
        ),
    ]