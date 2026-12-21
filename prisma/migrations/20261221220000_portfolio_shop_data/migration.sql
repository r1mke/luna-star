-- Portfolio version: the boutique's real name and contact details become fictional.
-- Only rows still holding the original seeded values change; admin edits stay.
UPDATE "Setting" SET "value" = 'Luna Star', "updatedAt" = now()
  WHERE "key" = 'shop.name' AND "value" = 'Mavi Star';
UPDATE "Setting" SET "value" = 'Demo ulica 1', "updatedAt" = now()
  WHERE "key" = 'shop.street' AND "value" LIKE 'Branilaca bb%';
UPDATE "Setting" SET "value" = '060 000 000', "updatedAt" = now()
  WHERE "key" = 'shop.phone' AND "value" = '062 888 929';

UPDATE "Category" SET "description" = replace("description", 'Mavi Staru', 'Luna Staru')
  WHERE "description" LIKE '%Mavi Staru%';

UPDATE "EmailTemplate"
  SET "subject" = replace("subject", 'Mavi Star', 'Luna Star'),
      "body" = replace("body", 'Mavi Star', 'Luna Star'),
      "updatedAt" = now()
  WHERE "customized" = false AND ("subject" LIKE '%Mavi Star%' OR "body" LIKE '%Mavi Star%');
