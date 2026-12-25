# Meet the sample: Daybreak Bakery

Daybreak is a fictional bakery with a deliberately unfinished storefront. It gives a judge both something to find and something to question. No GitHub account, repository, or local upload is needed for this example.

1. Follow the bakery tutorial and use its example brief and client reply. Confirm the scope you want to review. The client asks for a responsive site, a product catalog, a contact form and Stripe payments.
2. In **Code verification**, use the built-in bakery ZIP. Drag its tile onto the ZIP drop area or use the sample button (also works on touch or keyboard). Both paths give the ordinary ZIP scanner the same archive, not a prepared report.
3. Look up **Product catalog** and follow a file-and-line reference: the HTML contains three priced products, and the JavaScript lets visitors filter them. Then compare **Contact form** and the confirmed **Stripe payments** requirement. There is no form, checkout or payment integration in this source.
4. Interpret the difference: **Evidence found** is a lead to inspect, not a passing functional test; **Not located** refers to the scanned source only. Broad requirements such as “responsive website,” unresolved requirements, launch dates or approval may still need human review. Exact labels can vary with your scope wording and answers.

### For maintainers

The [example source](../examples/bakery/) runs offline by opening `index.html`. The ZIP contains exactly the HTML, CSS and JavaScript from that directory, not this guide or an answer key. BriefReady reads source text and never runs the uploaded app.

```sh
python3 scripts/build-bakery-sample.py          # rebuild the checked-in archive
python3 scripts/build-bakery-sample.py --check  # check that its bytes match the source
node --test tests/bakery-sample.test.mjs        # exercise the real ZIP scanner and matcher
```
